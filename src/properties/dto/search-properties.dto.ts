import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PropertyType } from '../entities/property.entity';

export class SearchPropertiesDto {
  @ApiPropertyOptional({ example: 'Bali', description: 'Filter by city' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ enum: PropertyType, example: PropertyType.HOTEL, description: 'Filter by property type' })
  @IsOptional()
  @IsEnum(PropertyType)
  type?: PropertyType;

  @ApiPropertyOptional({ example: 4.0, description: 'Minimum rating (0-5)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({ example: 1500000, description: 'Maximum room price per night' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ example: 2, description: 'Minimum capacity of rooms' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minCapacity?: number;

  @ApiPropertyOptional({ example: '2026-07-01', description: 'Check-in date (YYYY-MM-DD)' })
  @IsOptional()
  @IsISO8601()
  checkInDate?: string;

  @ApiPropertyOptional({ example: '2026-07-05', description: 'Check-out date (YYYY-MM-DD)' })
  @IsOptional()
  @IsISO8601()
  checkOutDate?: string;

  @ApiPropertyOptional({ example: 10, description: 'Limit of results to return (default: 10)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({ description: 'Base64 encoded cursor for pagination' })
  @IsOptional()
  @IsString()
  cursor?: string;
}
