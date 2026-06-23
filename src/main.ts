import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/exceptions/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors();

  // Use global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Use global validation pipes
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Setup Swagger
  const config = new DocumentBuilder()
    .setTitle('Property Booking Platform API')
    .setDescription(
      'A complete backend REST API for property searches, inventory management, transactions under pessimistic locking, and discount coupon operations.',
    )
    .setVersion('1.0')
    .addTag('Properties', 'Property listing and search endpoints')
    .addTag('Rooms', 'Room inventory configuration')
    .addTag('Bookings', 'Booking transactional operations (creation, cancellation, payment)')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`Swagger documentation available at: http://localhost:${port}/api/docs`);
}
bootstrap();
