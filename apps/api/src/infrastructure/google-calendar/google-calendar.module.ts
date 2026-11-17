import { Module } from '@nestjs/common';
import { GoogleCalendarApiService } from './google-calendar-api.service';
import { GoogleTasksApiService } from './google-tasks-api.service';

@Module({
  providers: [GoogleCalendarApiService, GoogleTasksApiService],
  exports: [GoogleCalendarApiService, GoogleTasksApiService],
})
export class GoogleCalendarModule {}
