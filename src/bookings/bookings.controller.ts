import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { Booking } from './entities/booking.entity';

@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new room booking (inside isolated transaction)' })
  @ApiResponse({ status: 201, description: 'Booking created successfully.', type: Booking })
  @ApiResponse({ status: 400, description: 'Invalid input or room unavailable.' })
  @ApiResponse({ status: 404, description: 'Room or property not found.' })
  create(@Body() createBookingDto: CreateBookingDto): Promise<Booking> {
    return this.bookingsService.createBooking(createBookingDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a booking' })
  @ApiResponse({ status: 200, description: 'Booking details retrieved.', type: Booking })
  @ApiResponse({ status: 404, description: 'Booking not found.' })
  findOne(@Param('id') id: string): Promise<Booking> {
    return this.bookingsService.getBookingDetail(id);
  }

  @Patch(':id/pay')
  @ApiOperation({ summary: 'Mark a valid PENDING booking as PAID' })
  @ApiResponse({ status: 200, description: 'Booking paid successfully.', type: Booking })
  @ApiResponse({ status: 400, description: 'Booking not in PENDING status.' })
  @ApiResponse({ status: 404, description: 'Booking not found.' })
  pay(@Param('id') id: string): Promise<Booking> {
    return this.bookingsService.payBooking(id);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a PENDING booking and restore room inventory (+1)' })
  @ApiResponse({ status: 200, description: 'Booking cancelled successfully.', type: Booking })
  @ApiResponse({ status: 400, description: 'PAID bookings cannot be cancelled.' })
  @ApiResponse({ status: 404, description: 'Booking not found.' })
  cancel(@Param('id') id: string): Promise<Booking> {
    return this.bookingsService.cancelBooking(id);
  }
}
