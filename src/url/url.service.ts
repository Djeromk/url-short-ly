import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Url } from './url.entity';
import { RedisService } from '../redis/redis.service';
import { nanoid } from 'nanoid';
import { UrlAnalyticsService } from './url-analytics.service';
import { UrlClick } from './url-click.entity';

@Injectable()
export class UrlService {
  constructor(
    @InjectRepository(Url)
    private urlRepository: Repository<Url>,
    private redisService: RedisService,
    private urlAnalyticsService: UrlAnalyticsService,

  ) {}

  async shorten(originalUrl: string): Promise<string> {
    const code = nanoid(8); // генерируем случайный 8-символьный код

    const url = this.urlRepository.create({ code, originalUrl });
    await this.urlRepository.save(url);

    await this.redisService.set(code, originalUrl, 86400);

    return code;
  }

  async findOriginalUrl(
    code: string,
    meta: { ip: string; userAgent: string; referrer: string },
  ): Promise<string> {
    const cached = await this.redisService.get(code);

    if (cached) {
      const url = await this.urlRepository.findOne({ where: { code } });
      if (url) {
        // Запускаем аналитику и инкремент параллельно, не ждём результата
        Promise.all([
          this.urlRepository.increment({ code }, 'clicks', 1),
          this.urlAnalyticsService.track({ url, ...meta }),
        ]).catch(console.error);
      }
      return cached;
    }

    const url = await this.urlRepository.findOne({ where: { code } });
    if (!url) {
      throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
    }

    await this.redisService.set(code, url.originalUrl, 86400);

    Promise.all([
      this.urlRepository.increment({ code }, 'clicks', 1),
      this.urlAnalyticsService.track({ url, ...meta }),
    ]).catch(console.error);

    return url.originalUrl;
  }
  // async findOriginalUrl(code: string): Promise<string> {
  //   // Сначала смотрим в Redis
  //   const cached = await this.redisService.get(code);
  //   if (cached) {
  //     // Обновляем счётчик асинхронно
  //     this.urlRepository.increment({ code }, 'clicks', 1);
  //     return cached;
  //   }

  //   // Если в кэше нет — идём в PostgreSQL
  //   const url = await this.urlRepository.findOne({ where: { code } });
  //   if (!url) {
  //     throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
  //   }

  //   // Кладём в кэш
  //   await this.redisService.set(code, url.originalUrl, 86400);
  //   await this.urlRepository.increment({ code }, 'clicks', 1);

  //   return url.originalUrl;
  // }


  // async getStats(code: string) {
  //   const url = await this.urlRepository.findOne({ where: { code } });
  //   if (!url) {
  //     throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
  //   }

  //   const clicks = await this.clickRepository.find({
  //     where: { url: { id: url.id } },
  //     order: { createdAt: 'DESC' },
  //     take: 100, // последние 100 переходов
  //   });

  //   // Группируем данные для удобного отображения
  //   const byCountry = this.groupBy(clicks, 'country');
  //   const byDevice = this.groupBy(clicks, 'device');
  //   const byBrowser = this.groupBy(clicks, 'browser');

  //   return {
  //     code: url.code,
  //     originalUrl: url.originalUrl,
  //     totalClicks: url.clicks,
  //     createdAt: url.createdAt,
  //     analytics: {
  //       byCountry,
  //       byDevice,
  //       byBrowser,
  //     },
  //     recentClicks: clicks.map(c => ({
  //       country: c.country,
  //       city: c.city,
  //       device: c.device,
  //       browser: c.browser,
  //       referrer: c.referrer,
  //       createdAt: c.createdAt,
  //     })),
  //   };
  // }

  // private groupBy(items: UrlClick[], field: keyof UrlClick): Record<string, number> {
  //   return items.reduce((acc, item) => {
  //     const key = (item[field] as string) ?? 'Unknown';
  //     acc[key] = (acc[key] ?? 0) + 1;
  //     return acc;
  //   }, {} as Record<string, number>);
  // }
  // async getStats(code: string) {
  //   const url = await this.urlRepository.findOne({ where: { code } });
  //   if (!url) {
  //     throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
  //   }

  //   return {
  //     code: url.code,
  //     originalUrl: url.originalUrl,
  //     clicks: url.clicks,
  //     createdAt: url.createdAt,
  //   };
  // }

}
