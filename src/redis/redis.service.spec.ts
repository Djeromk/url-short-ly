import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service';

// Мокаем ioredis полностью — не хотим реального подключения
const mockRedisInstance = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  quit: jest.fn().mockResolvedValue('OK'),
};

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedisInstance);
});

describe('RedisService', () => {
  let service: RedisService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config: Record<string, string | number> = {
                'redis.host': 'localhost',
                'redis.port': 6379,
              };
              return config[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
    service.onModuleInit(); // инициализируем клиент вручную
  });

  afterEach(() => jest.clearAllMocks());

  describe('get()', () => {
    it('возвращает значение из Redis', async () => {
      mockRedisInstance.get.mockResolvedValue('https://example.com');

      const result = await service.get('abc12345');

      expect(result).toBe('https://example.com');
      expect(mockRedisInstance.get).toHaveBeenCalledWith('abc12345');
    });

    it('возвращает null если ключ не найден', async () => {
      mockRedisInstance.get.mockResolvedValue(null);

      const result = await service.get('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('set()', () => {
    it('сохраняет значение с TTL', async () => {
      mockRedisInstance.set.mockResolvedValue('OK');

      await service.set('abc12345', 'https://example.com', 86400);

      expect(mockRedisInstance.set).toHaveBeenCalledWith(
        'abc12345',
        'https://example.com',
        'EX',
        86400,
      );
    });
  });

  describe('del()', () => {
    it('удаляет ключ из Redis', async () => {
      mockRedisInstance.del.mockResolvedValue(1);

      await service.del('abc12345');

      expect(mockRedisInstance.del).toHaveBeenCalledWith('abc12345');
    });
  });

  describe('onModuleDestroy()', () => {
    it('закрывает соединение при остановке', async () => {
      await service.onModuleDestroy();

      expect(mockRedisInstance.quit).toHaveBeenCalled();
    });
  });
});
