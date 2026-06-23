import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { Property, PropertyType } from '../src/properties/entities/property.entity';
import { Room } from '../src/rooms/entities/room.entity';
import { Coupon, CouponType } from '../src/coupons/entities/coupon.entity';
import { Booking, BookingStatus } from '../src/bookings/entities/booking.entity';
import { HttpExceptionFilter } from '../src/common/exceptions/http-exception.filter';

describe('Booking Platform (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    // Clear tables before each test
    await dataSource.query('TRUNCATE TABLE bookings CASCADE');
    await dataSource.query('TRUNCATE TABLE rooms CASCADE');
    await dataSource.query('TRUNCATE TABLE properties CASCADE');
    await dataSource.query('TRUNCATE TABLE coupons CASCADE');

    // Seed default coupons
    const couponRepo = dataSource.getRepository(Coupon);
    await couponRepo.save([
      couponRepo.create({
        code: 'NEWUSER10',
        type: CouponType.PERCENTAGE,
        value: 10,
        minTransaction: 500000,
        maxDiscount: 100000,
      }),
      couponRepo.create({
        code: 'STAYCATION50',
        type: CouponType.FIXED,
        value: 50000,
        minTransaction: 300000,
        maxDiscount: null,
      }),
    ]);
  });

  afterAll(async () => {
    await dataSource.destroy();
    await app.close();
  });

  describe('Property & Room Creation', () => {
    it('should create property and room, then fetch detail', async () => {
      // 1. Create Property
      const propRes = await request(app.getHttpServer())
        .post('/properties')
        .send({
          name: 'Grand Hyatt Bali',
          city: 'Bali',
          address: 'Nusa Dua, Bali',
          type: PropertyType.HOTEL,
          rating: 4.8,
        })
        .expect(201);

      const propertyId = propRes.body.id;
      expect(propertyId).toBeDefined();

      // 2. Create Room under property
      const roomRes = await request(app.getHttpServer())
        .post(`/properties/${propertyId}/rooms`)
        .send({
          name: 'Deluxe Suite',
          capacity: 2,
          pricePerNight: 1000000,
          totalUnit: 5,
        })
        .expect(201);

      expect(roomRes.body.id).toBeDefined();
      expect(roomRes.body.availableUnit).toBe(5);

      // 3. Get rooms of the property
      const roomsListRes = await request(app.getHttpServer())
        .get(`/properties/${propertyId}/rooms`)
        .expect(200);
      expect(roomsListRes.body).toHaveLength(1);
      expect(roomsListRes.body[0].name).toBe('Deluxe Suite');

      // 4. Get property details (should return info + list of available rooms)
      const detailRes = await request(app.getHttpServer())
        .get(`/properties/${propertyId}`)
        .expect(200);

      expect(detailRes.body.name).toBe('Grand Hyatt Bali');
      expect(detailRes.body.rooms).toHaveLength(1);
      expect(detailRes.body.rooms[0].name).toBe('Deluxe Suite');
    });
  });

  describe('Booking Operations & Calculations', () => {
    let property: Property;
    let room: Room;

    beforeEach(async () => {
      const propRepo = dataSource.getRepository(Property);
      const roomRepo = dataSource.getRepository(Room);

      property = await propRepo.save(
        propRepo.create({
          name: 'Grand Hyatt Bali',
          city: 'Bali',
          address: 'Nusa Dua, Bali',
          type: PropertyType.HOTEL,
          rating: 4.8,
        }),
      );

      room = await roomRepo.save(
        roomRepo.create({
          propertyId: property.id,
          name: 'Deluxe Suite',
          capacity: 2,
          pricePerNight: 1000000,
          totalUnit: 5,
          availableUnit: 5,
        }),
      );
    });

    it('should apply automatic 10% discount for stay >= 3 nights', async () => {
      // 3 nights stay: subtotal = 3,000,000. auto discount = 300,000. final_price = 2,700,000.
      const res = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-04',
        })
        .expect(201);

      expect(res.body.totalNights).toBe(3);
      expect(parseFloat(res.body.subtotal)).toBe(3000000);
      expect(parseFloat(res.body.discountAmount)).toBe(300000);
      expect(parseFloat(res.body.finalPrice)).toBe(2700000);
      expect(res.body.status).toBe(BookingStatus.PENDING);

      // Verify available units decremented by 1 (5 -> 4)
      const updatedRoom = await dataSource.getRepository(Room).findOneBy({ id: room.id });
      expect(updatedRoom?.availableUnit).toBe(4);
    });

    it('should apply percentage coupon NEWUSER10 correctly', async () => {
      // 1 night stay: subtotal = 1,000,000.
      // Auto discount = 0 (nights < 3).
      // NEWUSER10 coupon: 10% of subtotal = 100,000 (reaches max limit 100,000).
      // Final price = 1,000,000 - 100,000 = 900,000.
      const res = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
          couponCode: 'NEWUSER10',
        })
        .expect(201);

      expect(parseFloat(res.body.subtotal)).toBe(1000000);
      expect(parseFloat(res.body.discountAmount)).toBe(0);
      expect(parseFloat(res.body.couponDiscountAmount)).toBe(100000);
      expect(parseFloat(res.body.finalPrice)).toBe(900000);
    });

    it('should apply fixed coupon STAYCATION50 correctly', async () => {
      // 1 night stay: subtotal = 1,000,000.
      // STAYCATION50 coupon: fixed 50,000.
      // Final price = 950,000.
      const res = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
          couponCode: 'STAYCATION50',
        })
        .expect(201);

      expect(parseFloat(res.body.couponDiscountAmount)).toBe(50000);
      expect(parseFloat(res.body.finalPrice)).toBe(950000);
    });

    it('should reject booking if coupon minimum transaction is not met', async () => {
      // Create a cheap room: price = 100,000
      const cheapRoom = await dataSource.getRepository(Room).save(
        dataSource.getRepository(Room).create({
          propertyId: property.id,
          name: 'Cheap Dorm',
          capacity: 1,
          pricePerNight: 100000,
          totalUnit: 5,
          availableUnit: 5,
        }),
      );

      // Try booking for 1 night (subtotal = 100,000) using STAYCATION50 (min transaction = 300,000)
      await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Bob',
          customerEmail: 'bob@example.com',
          roomId: cheapRoom.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
          couponCode: 'STAYCATION50',
        })
        .expect(400); // Bad Request (min transaction not met)
    });

    it('should transition booking to PAID', async () => {
      const bookRes = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
        })
        .expect(201);

      const bookingId = bookRes.body.id;

      const payRes = await request(app.getHttpServer())
        .patch(`/bookings/${bookingId}/pay`)
        .expect(200);

      expect(payRes.body.status).toBe(BookingStatus.PAID);
    });

    it('should cancel PENDING booking and restore availableUnit', async () => {
      const bookRes = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
        })
        .expect(201);

      const bookingId = bookRes.body.id;

      // Available units should be 4
      let currentRoom = await dataSource.getRepository(Room).findOneBy({ id: room.id });
      expect(currentRoom?.availableUnit).toBe(4);

      // Cancel booking
      await request(app.getHttpServer())
        .patch(`/bookings/${bookingId}/cancel`)
        .expect(200);

      // Available units restored to 5
      currentRoom = await dataSource.getRepository(Room).findOneBy({ id: room.id });
      expect(currentRoom?.availableUnit).toBe(5);
    });

    it('should not allow cancelling PAID bookings', async () => {
      const bookRes = await request(app.getHttpServer())
        .post('/bookings')
        .send({
          customerName: 'Alice',
          customerEmail: 'alice@example.com',
          roomId: room.id,
          checkInDate: '2026-07-01',
          checkOutDate: '2026-07-02',
        })
        .expect(201);

      const bookingId = bookRes.body.id;

      // Pay booking
      await request(app.getHttpServer())
        .patch(`/bookings/${bookingId}/pay`)
        .expect(200);

      // Attempt to cancel
      await request(app.getHttpServer())
        .patch(`/bookings/${bookingId}/cancel`)
        .expect(400); // Bad Request (PAID cannot be cancelled)
    });
  });

  describe('Concurrency & Race Conditions', () => {
    it('should prevent double booking using pessimistic locking', async () => {
      const propRepo = dataSource.getRepository(Property);
      const roomRepo = dataSource.getRepository(Room);

      const property = await propRepo.save(
        propRepo.create({
          name: 'Concurrent Hotel',
          city: 'Bali',
          address: 'Nusa Dua, Bali',
          type: PropertyType.HOTEL,
          rating: 4.8,
        }),
      );

      // Only 1 available unit!
      const room = await roomRepo.save(
        roomRepo.create({
          propertyId: property.id,
          name: 'Last Room Single',
          capacity: 2,
          pricePerNight: 1000000,
          totalUnit: 1,
          availableUnit: 1,
        }),
      );

      // Trigger 2 bookings concurrently
      const bookingData = {
        customerName: 'Racer',
        customerEmail: 'racer@example.com',
        roomId: room.id,
        checkInDate: '2026-07-01',
        checkOutDate: '2026-07-02',
      };

      const promises = [
        request(app.getHttpServer()).post('/bookings').send(bookingData),
        request(app.getHttpServer()).post('/bookings').send(bookingData),
      ];

      const responses = await Promise.all(promises);

      // Check results: one must be 201 (success) and the other must be 400 (no units available)
      const statuses = responses.map((res) => res.status);
      expect(statuses).toContain(201);
      expect(statuses).toContain(400);

      // Verify that availableUnit is exactly 0
      const finalRoom = await roomRepo.findOneBy({ id: room.id });
      expect(finalRoom?.availableUnit).toBe(0);

      // Verify that only 1 booking exists in DB
      const bookingCount = await dataSource.getRepository(Booking).countBy({ roomId: room.id });
      expect(bookingCount).toBe(1);
    });
  });
});
