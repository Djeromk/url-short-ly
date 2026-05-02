import { Module } from '@nestjs/common';
import { RedisService } from './redis.service';

@Module({
  providers: [RedisService],
  exports: [RedisService], // экспортируем чтобы другие модули могли использовать
})
export class RedisModule {}
