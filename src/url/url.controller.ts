import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Res,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { UrlService } from './url.service';
import { CreateUrlDto } from './dto/create-url.dto';

@Controller()
export class UrlController {
  constructor(private readonly urlService: UrlService) {}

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
    return this.urlService.getStats(code);
  }

  @Get(':code')
  async redirect(@Param('code') code: string, @Res() res: Response) {
    const originalUrl = await this.urlService.findOriginalUrl(code);
    // 302 — временный редирект, браузер не будет кэшировать его
    return res.status(HttpStatus.FOUND).redirect(originalUrl);
  }
}
