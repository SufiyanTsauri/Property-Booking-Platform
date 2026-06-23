import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { Property, PropertyType } from '../properties/entities/property.entity';
import { Room } from '../rooms/entities/room.entity';
import { Coupon, CouponType } from '../coupons/entities/coupon.entity';
import { Booking } from '../bookings/entities/booking.entity';

dotenv.config();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'property_booking',
  entities: [Property, Room, Booking, Coupon],
  synchronize: true, // Ensure tables exist
});

async function run() {
  console.log('Initializing database connection for seeding...');
  await dataSource.initialize();
  console.log('Database connection initialized successfully.');

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    // 1. Clear existing data (in order of dependencies)
    console.log('Clearing old data...');
    await queryRunner.query('TRUNCATE TABLE bookings CASCADE');
    await queryRunner.query('TRUNCATE TABLE rooms CASCADE');
    await queryRunner.query('TRUNCATE TABLE properties CASCADE');
    await queryRunner.query('TRUNCATE TABLE coupons CASCADE');
    console.log('Data cleared.');

    // 2. Seed Coupons
    console.log('Seeding coupons...');
    const couponRepo = dataSource.getRepository(Coupon);
    const couponsData = [
      {
        code: 'NEWUSER10',
        type: CouponType.PERCENTAGE,
        value: 10,
        minTransaction: 500000,
        maxDiscount: 100000,
      },
      {
        code: 'STAYCATION50',
        type: CouponType.FIXED,
        value: 50000,
        minTransaction: 300000,
        maxDiscount: null,
      },
    ];
    await couponRepo.save(couponRepo.create(couponsData));
    console.log('Coupons seeded successfully.');

    // 3. Seed Properties & Rooms
    console.log('Seeding properties and rooms...');
    const propertyRepo = dataSource.getRepository(Property);
    const roomRepo = dataSource.getRepository(Room);

    // Property 1: HOTEL
    const prop1 = await propertyRepo.save(
      propertyRepo.create({
        name: 'Grand Hyatt Bali',
        city: 'Bali',
        address: 'Kawasan Wisata Nusa Dua BTDC, Bali',
        type: PropertyType.HOTEL,
        rating: 4.8,
      }),
    );
    await roomRepo.save([
      roomRepo.create({
        propertyId: prop1.id,
        name: 'Deluxe Room',
        capacity: 2,
        pricePerNight: 1200000,
        totalUnit: 10,
        availableUnit: 10,
      }),
      roomRepo.create({
        propertyId: prop1.id,
        name: 'Grand Suite',
        capacity: 4,
        pricePerNight: 2500000,
        totalUnit: 5,
        availableUnit: 5,
      }),
    ]);

    // Property 2: VILLA
    const prop2 = await propertyRepo.save(
      propertyRepo.create({
        name: 'Ubud Jungle Villa',
        city: 'Bali',
        address: 'Jl. Raya Campuhan, Ubud, Bali',
        type: PropertyType.VILLA,
        rating: 4.9,
      }),
    );
    await roomRepo.save([
      roomRepo.create({
        propertyId: prop2.id,
        name: 'Private Pool Villa',
        capacity: 2,
        pricePerNight: 3500000,
        totalUnit: 3,
        availableUnit: 3,
      }),
    ]);

    // Property 3: APARTMENT
    const prop3 = await propertyRepo.save(
      propertyRepo.create({
        name: 'Seminyak Chic Apartment',
        city: 'Bali',
        address: 'Jl. Kayu Aya, Seminyak, Bali',
        type: PropertyType.APARTMENT,
        rating: 4.2,
      }),
    );
    await roomRepo.save([
      roomRepo.create({
        propertyId: prop3.id,
        name: 'Studio Apartment',
        capacity: 2,
        pricePerNight: 800000,
        totalUnit: 15,
        availableUnit: 15,
      }),
    ]);

    // Property 4: GUEST_HOUSE
    const prop4 = await propertyRepo.save(
      propertyRepo.create({
        name: 'Kuta Backpacker Hostel',
        city: 'Bali',
        address: 'Jl. Popies II, Kuta, Bali',
        type: PropertyType.GUEST_HOUSE,
        rating: 3.8,
      }),
    );
    await roomRepo.save([
      roomRepo.create({
        propertyId: prop4.id,
        name: 'Dorm Bed Single',
        capacity: 1,
        pricePerNight: 150000,
        totalUnit: 20,
        availableUnit: 20,
      }),
    ]);

    // Property 5: HOTEL in Jakarta
    const prop5 = await propertyRepo.save(
      propertyRepo.create({
        name: 'Hotel Indonesia Kempinski',
        city: 'Jakarta',
        address: 'Jl. M.H. Thamrin No.1, Jakarta',
        type: PropertyType.HOTEL,
        rating: 4.7,
      }),
    );
    await roomRepo.save([
      roomRepo.create({
        propertyId: prop5.id,
        name: 'Superior Room',
        capacity: 2,
        pricePerNight: 2000000,
        totalUnit: 15,
        availableUnit: 15,
      }),
    ]);

    console.log('Properties and rooms seeded successfully.');
    console.log('Seeding completed successfully!');
  } catch (error) {
    console.error('Error during seeding:', error);
  } finally {
    await queryRunner.release();
    await dataSource.destroy();
  }
}

run();
