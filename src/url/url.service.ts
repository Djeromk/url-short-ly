import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Url } from './url.entity';
import { RedisService } from '../redis/redis.service';
import { nanoid } from 'nanoid';

@Injectable()
export class UrlService {
  constructor(
    @InjectRepository(Url)
    private urlRepository: Repository<Url>,
    private redisService: RedisService,
  ) {}

  async shorten(originalUrl: string): Promise<string> {
    const code = nanoid(8); // генерируем случайный 8-символьный код

    const url = this.urlRepository.create({ code, originalUrl });
    await this.urlRepository.save(url);

    await this.redisService.set(code, originalUrl, 86400);

    return code;
  }

  async findOriginalUrl(code: string): Promise<string> {
    // Сначала смотрим в Redis
    const cached = await this.redisService.get(code);
    if (cached) {
      // Обновляем счётчик асинхронно
      this.urlRepository.increment({ code }, 'clicks', 1);
      return cached;
    }

    // Если в кэше нет — идём в PostgreSQL
    const url = await this.urlRepository.findOne({ where: { code } });
    if (!url) {
      throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
    }

    // Кладём в кэш
    await this.redisService.set(code, url.originalUrl, 86400);
    await this.urlRepository.increment({ code }, 'clicks', 1);

    return url.originalUrl;
  }

  async getStats(code: string) {
    const url = await this.urlRepository.findOne({ where: { code } });
    if (!url) {
      throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
    }

    return {
      code: url.code,
      originalUrl: url.originalUrl,
      clicks: url.clicks,
      createdAt: url.createdAt,
    };
  }

}
