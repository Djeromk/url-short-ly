import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Res,
  HttpStatus,
  Req,
} from '@nestjs/common';
import type { Response } from 'express';
import { UrlService } from './url.service';
import { UrlAnalyticsService } from './url-analytics.service';
import { CreateUrlDto } from './dto/create-url.dto';
import type { Request } from 'express';

@Controller()
export class UrlController {
  constructor(private readonly urlService: UrlService,
    private  readonly analyticsService: UrlAnalyticsService,
  ) {}

  @Post('shorten')
  async shorten(@Body() dto: CreateUrlDto) {
    const code = await this.urlService.shorten(dto.url);
    return {
      shortUrl: `http://localhost:3000/${code}`,
      code,
    };
  }

  @Get('stats/:code')
  async getStats(@Param('code') code: string) {
    return this.analyticsService.getStats(code);
  }

  @Get(':code')
  async redirect(@Param('code') code: string, @Res() res: Response, @Req() req: Request) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      ?? req.ip;

    const originalUrl = await this.urlService.findOriginalUrl(code, {
      ip,
      userAgent: req.headers['user-agent'] ?? '',
      referrer: req.headers['referer'] ?? '',
    });

    return res.status(HttpStatus.FOUND).redirect(originalUrl);
  }
}
