import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Coupon } from './entities/coupon.entity';

@Injectable()
export class CouponsService {
  constructor(
    @InjectRepository(Coupon)
    private readonly couponRepository: Repository<Coupon>,
  ) {}

  async findByCode(code: string): Promise<Coupon | null> {
    return this.couponRepository.findOne({ where: { code } });
  }

  async createCoupon(data: Partial<Coupon>): Promise<Coupon> {
    const coupon = this.couponRepository.create(data);
    return this.couponRepository.save(coupon);
  }
}
