import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room } from './entities/room.entity';
import { Property } from '../properties/entities/property.entity';
import { CreateRoomDto } from './dto/create-room.dto';

@Injectable()
export class RoomsService {
  constructor(
    @InjectRepository(Room)
    private readonly roomRepository: Repository<Room>,
    @InjectRepository(Property)
    private readonly propertyRepository: Repository<Property>,
  ) {}

  async createRoom(propertyId: string, dto: CreateRoomDto): Promise<Room> {
    const property = await this.propertyRepository.findOne({ where: { id: propertyId } });
    if (!property) {
      throw new NotFoundException(`Property with ID "${propertyId}" not found`);
    }

    const availableUnit = dto.availableUnit !== undefined ? dto.availableUnit : dto.totalUnit;

    const room = this.roomRepository.create({
      ...dto,
      propertyId,
      availableUnit,
    });

    return this.roomRepository.save(room);
  }

  async getRoomsByProperty(propertyId: string): Promise<Room[]> {
    const property = await this.propertyRepository.findOne({ where: { id: propertyId } });
    if (!property) {
      throw new NotFoundException(`Property with ID "${propertyId}" not found`);
    }
    return this.roomRepository.find({ where: { propertyId } });
  }
}
