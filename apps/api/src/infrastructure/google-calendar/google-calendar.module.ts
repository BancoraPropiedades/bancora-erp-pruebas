import { Module } from '@nestjs/common';
import { GoogleCalendarApiService } from './google-calendar-api.service';

@Module({
  providers: [GoogleCalendarApiService],
  exports: [GoogleCalendarApiService],
})
export class GoogleCalendarModule {}
