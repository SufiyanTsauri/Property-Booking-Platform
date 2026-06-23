import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { PropertyType } from '../entities/property.entity';

export class CreatePropertyDto {
  @ApiProperty({ example: 'Grand Hyatt Bali', description: 'Name of the property' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Bali', description: 'City where the property is located' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ example: 'Kawasan Wisata Nusa Dua BTDC, Bali', description: 'Detailed address' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ enum: PropertyType, example: PropertyType.HOTEL, description: 'Type of property' })
  @IsEnum(PropertyType)
  type: PropertyType;

  @ApiProperty({ example: 4.8, description: 'Rating from 0 to 5', minimum: 0, maximum: 5 })
  @IsNumber()
  @Min(0)
  @Max(5)
  rating: number;
}
