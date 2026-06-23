import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateRoomDto {
  @ApiProperty({ example: 'Deluxe Ocean View', description: 'Name of the room' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 2, description: 'Capacity of the room (number of guests)' })
  @IsInt()
  @Min(1)
  capacity: number;

  @ApiProperty({ example: 1500000, description: 'Price per night in IDR/currency unit' })
  @IsNumber()
  @Min(0)
  pricePerNight: number;

  @ApiProperty({ example: 10, description: 'Total units of this room type' })
  @IsInt()
  @Min(1)
  totalUnit: number;

  @ApiPropertyOptional({ example: 10, description: 'Available units of this room type. Defaults to totalUnit.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  availableUnit?: number;
}
