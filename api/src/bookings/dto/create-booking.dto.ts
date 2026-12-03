import { IsDateString, IsInt } from 'class-validator';

export class CreateBookingDto {
  @IsInt()
  spaceId: number;

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;
}
