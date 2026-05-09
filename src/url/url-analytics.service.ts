import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UAParser } from 'ua-parser-js';
import * as geoip from 'geoip-lite';
import { UrlClick } from './url-click.entity';
import { Url } from './url.entity';

@Injectable()
export class UrlAnalyticsService {
  constructor(
	@InjectRepository(Url)
	private urlRepository: Repository<Url>,
	@InjectRepository(UrlClick)
	private clickRepository: Repository<UrlClick>,
  ) {}

  async track(params: {
    url: Url;
    ip: string;
    userAgent: string;
    referrer: string;
  }): Promise<void> {
    const { url, ip, userAgent, referrer } = params;

    const { device, browser, os } = this.parseUserAgent(userAgent);
    const { country, city } = this.getGeoByIp(ip);

	const click = this.clickRepository.create({
		url,
		ip,
		country,
		city,
		device,
		browser,
		os,
		referrer: referrer || null,
	  });

	  await this.clickRepository.save(click);
	}

  private parseUserAgent(ua: string) {
    if (!ua) return { device: null, browser: null, os: null };

    const parser = new UAParser(ua);
    const result = parser.getResult();
    return {
      browser: result.browser.name ?? null,
      os: result.os.name ?? null,
      device: result.device.type ?? 'desktop',
  }
  }
  private getGeoByIp(ip: string) {
    if (!ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168')) {
      return { country: 'Local', city: 'Local' };
    }

    const geo = geoip.lookup(ip);

    return {
      country: geo?.country ?? null,
      city: geo?.city ?? null,
    };
  }

  async getStats(code: string) {
	const url = await this.urlRepository.findOne({ where: { code } });
	if (!url) {
	  throw new NotFoundException(`Ссылка с кодом ${code} не найдена`);
	}

	const clicks = await this.clickRepository.find({
	  where: { url: { id: url.id } },
	  order: { createdAt: 'DESC' },
	  take: 100, // последние 100 переходов
	});

	// Группируем данные для удобного отображения
	const byCountry = this.groupBy(clicks, 'country');
	const byDevice = this.groupBy(clicks, 'device');
	const byBrowser = this.groupBy(clicks, 'browser');

	return {
	  code: url.code,
	  originalUrl: url.originalUrl,
	  totalClicks: url.clicks,
	  createdAt: url.createdAt,
	  analytics: {
		byCountry,
		byDevice,
		byBrowser,
	  },
	  recentClicks: clicks.map(c => ({
		country: c.country,
		city: c.city,
		device: c.device,
		browser: c.browser,
		referrer: c.referrer,
		createdAt: c.createdAt,
	  })),
	};
  }

  private groupBy(items: UrlClick[], field: keyof UrlClick): Record<string, number> {
	return items.reduce((acc, item) => {
	  const key = (item[field] as string) ?? 'Unknown';
	  acc[key] = (acc[key] ?? 0) + 1;
	  return acc;
	}, {} as Record<string, number>);
  }
}
