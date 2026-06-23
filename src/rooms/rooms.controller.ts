import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RoomsService } from './rooms.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { Room } from './entities/room.entity';

@ApiTags('Rooms')
@Controller('properties/:propertyId/rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a room for a property' })
  @ApiResponse({ status: 201, description: 'Room created successfully.', type: Room })
  @ApiResponse({ status: 404, description: 'Property not found.' })
  create(
    @Param('propertyId') propertyId: string,
    @Body() createRoomDto: CreateRoomDto,
  ): Promise<Room> {
    return this.roomsService.createRoom(propertyId, createRoomDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all rooms of a property' })
  @ApiResponse({ status: 200, description: 'List of rooms.', type: [Room] })
  @ApiResponse({ status: 404, description: 'Property not found.' })
  findAll(@Param('propertyId') propertyId: string): Promise<Room[]> {
    return this.roomsService.getRoomsByProperty(propertyId);
  }
}
