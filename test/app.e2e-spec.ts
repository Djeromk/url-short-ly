import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';
import { RedisService } from './../src/redis/redis.service';

/**
 * E2E-тесты запускаются против реального приложения.
 * Требуют запущенных PostgreSQL и Redis (через docker-compose).
 *
 * Запуск: npm run test:e2e
 */
describe('URL Shortener (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let redisService: RedisService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    dataSource = moduleFixture.get(DataSource);
    redisService = moduleFixture.get(RedisService);
  });

  afterAll(async () => {
    // Чистим тестовые данные и закрываем приложение
    await dataSource.query(`DELETE FROM urls WHERE code LIKE 'test_%'`);
    await app.close();
  });

  // ─── GET / ──────────────────────────────────────────────────────────────────

  describe('GET /', () => {
    it('возвращает Hello World!', () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(200)
        .expect('Hello World!');
    });
  });

  // ─── POST /shorten ──────────────────────────────────────────────────────────

  describe('POST /shorten', () => {
    it('создаёт короткую ссылку для валидного URL', async () => {
      const res = await request(app.getHttpServer())
        .post('/shorten')
        .send({ url: 'https://github.com' })
        .expect(201);

      expect(res.body).toHaveProperty('shortUrl');
      expect(res.body).toHaveProperty('code');
      expect((res.body as { shortUrl: string }).shortUrl).toMatch(
        /^http:\/\/localhost:3000\/.+/,
      );
      expect(typeof (res.body as { code: string }).code).toBe('string');
      expect((res.body as { code: string }).code.length).toBeGreaterThan(0);
    });

    it('возвращает 400 для невалидного URL', async () => {
      const res = await request(app.getHttpServer())
        .post('/shorten')
        .send({ url: 'not-a-url' })
        .expect(400);

      expect((res.body as { message: string }).message).toBeDefined();
    });

    it('возвращает 400 если тело пустое', async () => {
      await request(app.getHttpServer()).post('/shorten').send({}).expect(400);
    });

    it('игнорирует лишние поля (whitelist)', async () => {
      const res = await request(app.getHttpServer())
        .post('/shorten')
        .send({ url: 'https://example.org', extra: 'ignored' })
        .expect(201);

      expect((res.body as { code: string }).code).toBeDefined();
    });
  });

  // ─── GET /:code ─────────────────────────────────────────────────────────────

  describe('GET /:code', () => {
    let createdCode: string;

    beforeAll(async () => {
      // Создаём ссылку для тестов редиректа
      const res = await request(app.getHttpServer())
        .post('/shorten')
        .send({ url: 'https://nestjs.com' });
      createdCode = (res.body as { code: string }).code;
    });

    it('делает 302-редирект на оригинальный URL', async () => {
      const res = await request(app.getHttpServer())
        .get(`/${createdCode}`)
        .expect(302);

      expect(res.headers.location).toBe('https://nestjs.com');
    });

    it('повторный запрос (из кэша) тоже редиректит', async () => {
      const res = await request(app.getHttpServer())
        .get(`/${createdCode}`)
        .expect(302);

      expect(res.headers.location).toBe('https://nestjs.com');
    });

    it('возвращает 404 для несуществующего кода', async () => {
      await request(app.getHttpServer()).get('/nonexistentcode000').expect(404);
    });
  });

  // ─── Интеграция Redis ────────────────────────────────────────────────────────

  describe('Redis caching', () => {
    it('после создания ссылки код должен быть в Redis', async () => {
      const res = await request(app.getHttpServer())
        .post('/shorten')
        .send({ url: 'https://redis.io' })
        .expect(201);

      const cached = await redisService.get(
        (res.body as { code: string }).code,
      );
      expect(cached).toBe('https://redis.io');
    });
  });
});
