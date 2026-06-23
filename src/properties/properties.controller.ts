import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiOkResponse } from '@nestjs/swagger';
import { PropertiesService } from './properties.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { SearchPropertiesDto } from './dto/search-properties.dto';
import { Property } from './entities/property.entity';

@ApiTags('Properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new property' })
  @ApiResponse({ status: 201, description: 'The property has been successfully created.', type: Property })
  @ApiResponse({ status: 400, description: 'Invalid input data.' })
  create(@Body() createPropertyDto: CreatePropertyDto): Promise<Property> {
    return this.propertiesService.createProperty(createPropertyDto);
  }

  @Get()
  @ApiOperation({ summary: 'Search properties with filtering and cursor-based pagination' })
  @ApiOkResponse({
    description: 'List of matching properties with pagination metadata.',
    schema: {
      properties: {
        data: {
          type: 'array',
          items: { $ref: '#/components/schemas/Property' },
        },
        nextCursor: { type: 'string', nullable: true },
        hasNextPage: { type: 'boolean' },
      },
    },
  })
  @UsePipes(new ValidationPipe({ transform: true }))
  search(@Query() query: SearchPropertiesDto) {
    return this.propertiesService.searchProperties(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get property detail with available rooms' })
  @ApiResponse({ status: 200, description: 'Property detail retrieved successfully.', type: Property })
  @ApiResponse({ status: 404, description: 'Property not found.' })
  findOne(@Param('id') id: string): Promise<Property> {
    return this.propertiesService.getPropertyDetail(id);
  }
}
