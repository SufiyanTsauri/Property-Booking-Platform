import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ example: 'John Doe', description: 'Customer full name' })
  @IsString()
  @IsNotEmpty()
  customerName: string;

  @ApiProperty({ example: 'john.doe@example.com', description: 'Customer email address' })
  @IsEmail()
  @IsNotEmpty()
  customerEmail: string;

  @ApiProperty({ example: '4a6b29f7-7b24-4a61-9f19-b073d19d4f15', description: 'UUID of the room' })
  @IsUUID()
  @IsNotEmpty()
  roomId: string;

  @ApiProperty({ example: '2026-07-01', description: 'Check-in date (YYYY-MM-DD)' })
  @IsISO8601()
  @IsNotEmpty()
  checkInDate: string;

  @ApiProperty({ example: '2026-07-05', description: 'Check-out date (YYYY-MM-DD)' })
  @IsISO8601()
  @IsNotEmpty()
  checkOutDate: string;

  @ApiPropertyOptional({ example: 'NEWUSER10', description: 'Optional promo/coupon code' })
  @IsOptional()
  @IsString()
  couponCode?: string;
}
