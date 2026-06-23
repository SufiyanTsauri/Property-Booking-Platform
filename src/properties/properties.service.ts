import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Property } from './entities/property.entity';
import { CreatePropertyDto } from './dto/create-property.dto';
import { SearchPropertiesDto } from './dto/search-properties.dto';

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property)
    private readonly propertyRepository: Repository<Property>,
  ) {}

  async createProperty(dto: CreatePropertyDto): Promise<Property> {
    const property = this.propertyRepository.create(dto);
    return this.propertyRepository.save(property);
  }

  async getPropertyDetail(id: string): Promise<Property> {
    const property = await this.propertyRepository.createQueryBuilder('property')
      .leftJoinAndSelect('property.rooms', 'room')
      .where('property.id = :id', { id })
      .getOne();

    if (!property) {
      throw new NotFoundException(`Property with ID "${id}" not found`);
    }

    // Must include property info + list of available rooms (available_unit > 0)
    property.rooms = property.rooms.filter((room) => room.availableUnit > 0);

    return property;
  }

  async searchProperties(query: SearchPropertiesDto) {
    const {
      city,
      type,
      minRating,
      maxPrice,
      minCapacity,
      checkInDate,
      checkOutDate,
      limit,
      cursor,
    } = query;

    // Validate date logic
    if (checkInDate && checkOutDate) {
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);
      if (checkOut <= checkIn) {
        throw new BadRequestException('checkOutDate must be after checkInDate');
      }
    } else if (checkInDate || checkOutDate) {
      throw new BadRequestException('Both checkInDate and checkOutDate must be provided together');
    }

    // Step 1: Query distinct property IDs that match all filters (including room filters)
    const idQuery = this.propertyRepository.createQueryBuilder('property')
      .select('property.id', 'id')
      .distinct(true)
      .leftJoin('property.rooms', 'room');

    if (city) {
      idQuery.andWhere('LOWER(property.city) = LOWER(:city)', { city });
    }

    if (type) {
      idQuery.andWhere('property.type = :type', { type });
    }

    if (minRating !== undefined) {
      idQuery.andWhere('property.rating >= :minRating', { minRating });
    }

    if (maxPrice !== undefined) {
      idQuery.andWhere('room.pricePerNight <= :maxPrice', { maxPrice });
    }

    if (minCapacity !== undefined) {
      idQuery.andWhere('room.capacity >= :minCapacity', { minCapacity });
    }

    if (checkInDate && checkOutDate) {
      idQuery.andWhere((qb) => {
        const subQuery = qb.subQuery()
          .select('COUNT(*)')
          .from('bookings', 'b')
          .where('b.room_id = room.id')
          .andWhere("b.status IN ('PENDING', 'PAID')")
          .andWhere('b.check_in_date < :checkOutDate')
          .andWhere('b.check_out_date > :checkInDate')
          .getQuery();
        return `room.totalUnit - (${subQuery}) > 0`;
      }, { checkInDate, checkOutDate });
    } else {
      idQuery.andWhere('room.availableUnit > 0');
    }

    // Apply cursor condition if present
    if (cursor) {
      try {
        const decodedId = Buffer.from(cursor, 'base64').toString('ascii');
        if (decodedId) {
          idQuery.andWhere('property.id > :decodedId', { decodedId });
        }
      } catch (err) {
        throw new BadRequestException('Invalid cursor value');
      }
    }

    // Sort and limit by limit + 1 to check if there is a next page
    idQuery.orderBy('property.id', 'ASC');
    idQuery.limit(limit + 1);

    const rawResults = await idQuery.getRawMany();
    const ids = rawResults.map((r) => r.id);

    const hasNextPage = ids.length > limit;
    const activeIds = hasNextPage ? ids.slice(0, limit) : ids;

    let properties: Property[] = [];
    if (activeIds.length > 0) {
      // Step 2: Fetch the full properties and their matching available rooms to avoid N+1
      properties = await this.propertyRepository.createQueryBuilder('property')
        .leftJoinAndSelect('property.rooms', 'room')
        .where('property.id IN (:...activeIds)', { activeIds })
        .orderBy('property.id', 'ASC')
        .getMany();

      // Filter rooms of each property in TypeScript to match criteria
      for (const property of properties) {
        property.rooms = property.rooms.filter((room) => {
          if (maxPrice !== undefined && room.pricePerNight > maxPrice) return false;
          if (minCapacity !== undefined && room.capacity < minCapacity) return false;
          if (room.availableUnit <= 0) return false;
          return true;
        });
      }
    }

    // Build the next cursor
    let nextCursor: string | null = null;
    if (hasNextPage && activeIds.length > 0) {
      const lastId = activeIds[activeIds.length - 1];
      nextCursor = Buffer.from(lastId).toString('base64');
    }

    return {
      data: properties,
      nextCursor,
      hasNextPage,
    };
  }
}
