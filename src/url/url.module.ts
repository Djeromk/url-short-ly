import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UrlController } from './url.controller';
import { UrlService } from './url.service';
import { Url } from './url.entity';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Url]), // регистрируем Entity для этого модуля
    RedisModule, // подключаем Redis
  ],
  controllers: [UrlController],
  providers: [UrlService],
})
export class UrlModule {}
