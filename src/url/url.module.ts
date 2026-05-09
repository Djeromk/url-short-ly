import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UrlController } from './url.controller';
import { UrlService } from './url.service';
import { UrlAnalyticsService } from './url-analytics.service';
import { Url } from './url.entity';
import { UrlClick } from './url-click.entity';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Url, UrlClick]),
    RedisModule,
  ],
  controllers: [UrlController],
  providers: [UrlService, UrlAnalyticsService],
})
export class UrlModule {}
