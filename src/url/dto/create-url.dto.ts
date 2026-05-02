import { IsUrl } from 'class-validator';

export class CreateUrlDto {
  @IsUrl({}, { message: 'Некорректный URL' })
  url: string;
}
