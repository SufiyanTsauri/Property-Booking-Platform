import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Booking, BookingStatus } from './entities/booking.entity';
import { Room } from '../rooms/entities/room.entity';
import { Property } from '../properties/entities/property.entity';
import { Coupon, CouponType } from '../coupons/entities/coupon.entity';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    private readonly dataSource: DataSource,
  ) {}

  async createBooking(dto: CreateBookingDto): Promise<Booking> {
    const {
      customerName,
      customerEmail,
      roomId,
      checkInDate,
      checkOutDate,
      couponCode,
    } = dto;

    // Use a database transaction
    return this.dataSource.transaction(async (entityManager) => {
      // 1. Validate room and property existence using pessimistic write lock
      const room = await entityManager.findOne(Room, {
        where: { id: roomId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!room) {
        throw new NotFoundException(`Room with ID "${roomId}" not found`);
      }

      const property = await entityManager.findOne(Property, {
        where: { id: room.propertyId },
      });

      if (!property) {
        throw new NotFoundException(`Property for room ID "${roomId}" not found`);
      }

      // 2. Validate checkOutDate is after checkInDate
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);

      // Validate checkIn and checkOut dates are valid dates
      if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
        throw new BadRequestException('Invalid check-in or check-out date');
      }

      if (checkOut <= checkIn) {
        throw new BadRequestException('checkOutDate must be after checkInDate');
      }

      // Calculate total nights
      const timeDiff = checkOut.getTime() - checkIn.getTime();
      const totalNights = Math.ceil(timeDiff / (1000 * 3600 * 24));

      // 3. Check room availability
      if (room.availableUnit <= 0) {
        throw new BadRequestException('No units available for this room');
      }

      // 4. Calculate pricing
      const subtotal = room.pricePerNight * totalNights;

      // Automatic Discount: If stay >= 3 nights, 10% discount from subtotal
      const discountAmount = totalNights >= 3 ? subtotal * 0.1 : 0;

      // Coupon Discount validation
      let couponDiscountAmount = 0;
      if (couponCode) {
        const coupon = await entityManager.findOne(Coupon, {
          where: { code: couponCode },
        });

        if (!coupon) {
          throw new BadRequestException('Invalid coupon code');
        }

        // Validate min transaction:
        // Note: min_transaction check is compared against subtotal (or subtotal - automatic discount).
        // Let's compare against the base subtotal.
        if (subtotal < coupon.minTransaction) {
          throw new BadRequestException(
            `Minimum transaction of ${coupon.minTransaction} is required to use this coupon`,
          );
        }

        // Apply discount based on coupon rules
        if (coupon.code === 'NEWUSER10') {
          // 10% discount, max 100,000
          const calcDiscount = subtotal * 0.1;
          couponDiscountAmount = Math.min(calcDiscount, 100000);
        } else if (coupon.code === 'STAYCATION50') {
          // Fixed 50,000 discount
          couponDiscountAmount = 50000;
        } else {
          // General mapping
          if (coupon.type === CouponType.PERCENTAGE) {
            const calcDiscount = subtotal * (coupon.value / 100);
            couponDiscountAmount = coupon.maxDiscount
              ? Math.min(calcDiscount, coupon.maxDiscount)
              : calcDiscount;
          } else {
            couponDiscountAmount = coupon.value;
          }
        }
      }

      const finalPrice = Math.max(0, subtotal - discountAmount - couponDiscountAmount);

      // 5. Generate a unique booking code
      const dateStr = checkInDate.replace(/-/g, '');
      const randStr = Math.random().toString(36).substring(2, 8).toUpperCase();
      const bookingCode = `BK-${dateStr}-${randStr}`;

      // Check uniqueness just in case
      const existingBooking = await entityManager.findOne(Booking, {
        where: { bookingCode },
      });
      if (existingBooking) {
        throw new ConflictException('Generated booking code conflict, please retry');
      }

      // 6. Deduct 1 from available_unit
      room.availableUnit -= 1;
      await entityManager.save(room);

      // 7. Save booking with 'PENDING' status
      const booking = entityManager.create(Booking, {
        bookingCode,
        customerName,
        customerEmail,
        roomId,
        checkInDate,
        checkOutDate,
        totalNights,
        subtotal,
        discountAmount,
        couponDiscountAmount,
        finalPrice,
        status: BookingStatus.PENDING,
      });

      return entityManager.save(booking);
    });
  }

  async payBooking(id: string): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({
      where: { id },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID "${id}" not found`);
    }

    if (booking.status !== BookingStatus.PENDING) {
      throw new BadRequestException(
        `Booking status must be PENDING to pay. Current status: ${booking.status}`,
      );
    }

    booking.status = BookingStatus.PAID;
    return this.bookingRepository.save(booking);
  }

  async cancelBooking(id: string): Promise<Booking> {
    return this.dataSource.transaction(async (entityManager) => {
      const booking = await entityManager.findOne(Booking, {
        where: { id },
      });

      if (!booking) {
        throw new NotFoundException(`Booking with ID "${id}" not found`);
      }

      if (booking.status === BookingStatus.PAID) {
        throw new BadRequestException('PAID bookings cannot be cancelled');
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new BadRequestException('Booking is already cancelled');
      }

      if (booking.status === BookingStatus.EXPIRED) {
        throw new BadRequestException('Expired bookings cannot be cancelled');
      }

      // Restore (+1) available_unit
      const room = await entityManager.findOne(Room, {
        where: { id: booking.roomId },
        lock: { mode: 'pessimistic_write' },
      });

      if (room) {
        room.availableUnit += 1;
        await entityManager.save(room);
      }

      booking.status = BookingStatus.CANCELLED;
      return entityManager.save(booking);
    });
  }

  async getBookingDetail(id: string): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: { room: { property: true } },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID "${id}" not found`);
    }

    return booking;
  }
}
